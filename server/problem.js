/** An error whose message is meant for the person using the app. */
export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
