import bcrypt from "bcryptjs";
import db from "./db.js";

const SEED_USERS = [
  { name: "Talha", email: "talha@test.com", password: "123456" },
  { name: "Reviewer", email: "reviewer@test.com", password: "123456" },
];

const WELCOME_DOC = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Welcome to Collaborative Document Editor" }],
    },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "This is a sample document. Start editing, share it with another user, or create a new document from the dashboard.",
        },
      ],
    },
  ],
};

export default function seed() {
  const insertUser = db.prepare(
    "INSERT OR IGNORE INTO users (name, email, password) VALUES (?, ?, ?)"
  );

  for (const user of SEED_USERS) {
    const hashed = bcrypt.hashSync(user.password, 10);
    insertUser.run(user.name, user.email, hashed);
  }

  const owner = db.prepare("SELECT id FROM users WHERE email = ?").get("talha@test.com");

  if (owner) {
    const existingDoc = db
      .prepare("SELECT id FROM documents WHERE owner_id = ? LIMIT 1")
      .get(owner.id);

    if (!existingDoc) {
      db.prepare(
        "INSERT INTO documents (title, content_json, owner_id) VALUES (?, ?, ?)"
      ).run("Welcome Document", JSON.stringify(WELCOME_DOC), owner.id);
    }
  }

  console.log("Database seeded successfully.");
  console.log("Seed users:");
  SEED_USERS.forEach((u) => console.log(`  ${u.email} / ${u.password}`));
}


