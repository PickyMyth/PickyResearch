import { randomBytes, pbkdf2Sync } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { writeFile, access } from "node:fs/promises";
const rl = createInterface({ input: process.stdin, output: process.stdout });
const accounts = [];
for (const file of [".dev.vars", "accounts.secret"]) {
  try {
    await access(file);
    console.error(
      file + " already exists. Move it to a secure backup before regenerating.",
    );
    process.exit(1);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
console.log(
  "Create exactly three researcher profiles. Local profile selection is password-free.",
);
try {
  for (let i = 1; i <= 3; i++) {
    const name =
      (await rl.question("Display name for researcher " + i + ": ")).trim() ||
      "Researcher " + i;
    const username = "researcher" + i,
      password = randomBytes(20).toString("base64url"),
      salt = randomBytes(16).toString("hex");
    accounts.push({
      username,
      name,
      salt,
      hash: pbkdf2Sync(
        password,
        Buffer.from(salt, "hex"),
        20000,
        32,
        "sha256",
      ).toString("hex"),
    });
    console.log("  Profile: " + name);
  }
  const content = Buffer.from(JSON.stringify(accounts), "utf8").toString(
    "base64",
  );
  await writeFile(".dev.vars", "ACCOUNTS=" + content + "\nLOCAL_PROFILES=true\nAI_MASTER_KEY=" + randomBytes(32).toString("hex") + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  await writeFile("accounts.secret", content, { mode: 0o600, flag: "wx" });
  console.log(
    "Created private .dev.vars and accounts.secret. To deploy: npx wrangler secret put ACCOUNTS < accounts.secret",
  );
} finally {
  rl.close();
}
