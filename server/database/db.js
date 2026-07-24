import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "app.db");

function nowIso() {
	return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function clone(value) {
	return value == null ? value : JSON.parse(JSON.stringify(value));
}

function normalize(sql) {
	return sql.replace(/\s+/g, " ").trim().toLowerCase();
}

function freshState() {
	return {
		users: [],
		documents: [],
		shares: [],
		sequences: { users: 1, documents: 1, shares: 1 },
	};
}

function loadState() {
	if (!fs.existsSync(DB_PATH)) {
		return freshState();
	}

	try {
		const parsed = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
		return {
			users: Array.isArray(parsed.users) ? parsed.users : [],
			documents: Array.isArray(parsed.documents) ? parsed.documents : [],
			shares: Array.isArray(parsed.shares) ? parsed.shares : [],
			sequences: {
				users: parsed.sequences?.users || 1,
				documents: parsed.sequences?.documents || 1,
				shares: parsed.sequences?.shares || 1,
			},
		};
	} catch {
		return freshState();
	}
}

class Statement {
	constructor(db, sql) {
		this.db = db;
		this.sql = normalize(sql);
	}

	get(...params) {
		return clone(this.db.executeSelect(this.sql, params, true));
	}

	all(...params) {
		return this.db.executeSelect(this.sql, params, false).map((row) => clone(row));
	}

	run(...params) {
		return this.db.executeRun(this.sql, params);
	}
}

class JsonDatabase {
	constructor(filePath) {
		this.filePath = filePath;
		this.state = loadState();
		this.persist();
	}

	persist() {
		const tempPath = `${this.filePath}.tmp`;
		fs.writeFileSync(tempPath, JSON.stringify(this.state, null, 2));
		fs.renameSync(tempPath, this.filePath);
	}

	pragma() {}

	exec() {
		this.persist();
	}

	close() {
		this.persist();
	}

	prepare(sql) {
		return new Statement(this, sql);
	}

	nextId(table) {
		const id = this.state.sequences[table] || 1;
		this.state.sequences[table] = id + 1;
		return id;
	}

	findUserById(id) {
		return this.state.users.find((user) => user.id === Number(id));
	}

	findUserByEmail(email) {
		const normalizedEmail = String(email).trim().toLowerCase();
		return this.state.users.find((user) => user.email === normalizedEmail);
	}

	findDocumentById(id) {
		return this.state.documents.find((document) => document.id === Number(id));
	}

	findShare(documentId, userId) {
		return this.state.shares.find(
			(share) => share.document_id === Number(documentId) && share.user_id === Number(userId)
		);
	}

	persistAndReturn(result) {
		this.persist();
		return result;
	}

	executeSelect(sql, params, singleRow) {
		if (sql === "select count(*) as count from users") {
			return { count: this.state.users.length };
		}

		if (sql === "select * from users where email = ?") {
			return this.findUserByEmail(params[0]);
		}

		if (sql === "select * from users where id = ?") {
			return this.findUserById(params[0]);
		}

		if (sql === "select id, name, email from users where email = ?") {
			const user = this.findUserByEmail(params[0]);
			return user ? { id: user.id, name: user.name, email: user.email } : undefined;
		}

		if (sql === "select id, name, email from users where id = ?") {
			const user = this.findUserById(params[0]);
			return user ? { id: user.id, name: user.name, email: user.email } : undefined;
		}

		if (sql === "select id from users where email = ?") {
			const user = this.findUserByEmail(params[0]);
			return user ? { id: user.id } : undefined;
		}

		if (sql === "select name from users where id = ?") {
			const user = this.findUserById(params[0]);
			return user ? { name: user.name } : undefined;
		}

		if (sql === "select * from documents where id = ?") {
			return this.findDocumentById(params[0]);
		}

		if (sql === "select id from documents where owner_id = ? limit 1") {
			const document = this.state.documents.find((row) => row.owner_id === Number(params[0]));
			return document ? { id: document.id } : undefined;
		}

		if (sql === "select * from shares where document_id = ? and user_id = ?") {
			return this.findShare(params[0], params[1]);
		}

		if (
			sql ===
			"select d.*, u.name as owner_name from documents d join users u on u.id = d.owner_id where d.owner_id = ? order by d.updated_at desc"
		) {
			return this.state.documents
				.filter((document) => document.owner_id === Number(params[0]))
				.sort((left, right) => right.updated_at.localeCompare(left.updated_at))
				.map((document) => ({
					...clone(document),
					owner_name: this.findUserById(document.owner_id)?.name,
				}));
		}

		if (
			sql ===
			"select d.*, u.name as owner_name, s.permission from documents d join shares s on s.document_id = d.id join users u on u.id = d.owner_id where s.user_id = ? order by d.updated_at desc"
		) {
			return this.state.shares
				.filter((share) => share.user_id === Number(params[0]))
				.map((share) => {
					const document = this.findDocumentById(share.document_id);
					const owner = document ? this.findUserById(document.owner_id) : undefined;
					return document
						? {
								...clone(document),
								owner_name: owner?.name,
								permission: share.permission,
							}
						: null;
				})
				.filter(Boolean)
				.sort((left, right) => right.updated_at.localeCompare(left.updated_at));
		}

		return singleRow ? undefined : [];
	}

	executeRun(sql, params) {
		if (sql === "insert or ignore into users (name, email, password) values (?, ?, ?)") {
			const [name, email, password] = params;
			const normalizedEmail = String(email).trim().toLowerCase();
			if (this.findUserByEmail(normalizedEmail)) {
				return this.persistAndReturn({ changes: 0, lastInsertRowid: undefined });
			}

			const user = {
				id: this.nextId("users"),
				name,
				email: normalizedEmail,
				password,
			};
			this.state.users.push(user);
			return this.persistAndReturn({ changes: 1, lastInsertRowid: user.id });
		}

		if (sql === "insert into documents (title, content_json, owner_id) values (?, ?, ?)") {
			const [title, contentJson, ownerId] = params;
			const document = {
				id: this.nextId("documents"),
				title,
				content_json: contentJson,
				owner_id: Number(ownerId),
				created_at: nowIso(),
				updated_at: nowIso(),
			};
			this.state.documents.push(document);
			return this.persistAndReturn({ changes: 1, lastInsertRowid: document.id });
		}

		if (sql === "update documents set title = ?, content_json = ?, updated_at = datetime('now') where id = ?") {
			const [title, contentJson, id] = params;
			const document = this.findDocumentById(id);
			if (!document) {
				return this.persistAndReturn({ changes: 0, lastInsertRowid: undefined });
			}

			document.title = title;
			document.content_json = contentJson;
			document.updated_at = nowIso();
			return this.persistAndReturn({ changes: 1, lastInsertRowid: document.id });
		}

		if (sql === "delete from documents where id = ?") {
			const id = Number(params[0]);
			const before = this.state.documents.length;
			this.state.documents = this.state.documents.filter((document) => document.id !== id);
			this.state.shares = this.state.shares.filter((share) => share.document_id !== id);
			return this.persistAndReturn({ changes: before - this.state.documents.length, lastInsertRowid: id });
		}

		if (sql === "insert into shares (document_id, user_id, permission) values (?, ?, 'edit')") {
			const [documentId, userId] = params;
			const share = {
				id: this.nextId("shares"),
				document_id: Number(documentId),
				user_id: Number(userId),
				permission: "edit",
				created_at: nowIso(),
			};
			this.state.shares.push(share);
			return this.persistAndReturn({ changes: 1, lastInsertRowid: share.id });
		}

		return this.persistAndReturn({ changes: 0, lastInsertRowid: undefined });
	}
}

const db = new JsonDatabase(DB_PATH);

export default db;
