import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
export const app = express();
const db = new DatabaseSync(process.env.DB || "app.sqlite");
const sql = (q) => db.prepare(q);
const key = () => randomBytes(20).toString("hex");
app.use(express.json(), express.static("public"));
import { buildSchema, graphql } from "graphql";
db.exec(`CREATE TABLE IF NOT EXISTS boards(code TEXT PRIMARY KEY,name TEXT);
CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY,board TEXT,title TEXT,owner TEXT,due TEXT,status INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS by_board ON tasks(board,status);`);
const schema = buildSchema(`
type Task {id:Int!,title:String!,owner:String!,due:String!,status:Int!}
type Board {name:String!,tasks:[Task!]!}
type Query {board:Board!}
type Mutation {
 create(name:String!):String!
 add(title:String!,owner:String!,due:String!):Int!
 move(id:Int!,status:Int!):Boolean!
 remove(id:Int!):Boolean!
}`);
function clean(value) {
  if (!value.trim() || value.length > 150)
    throw Error("Use 1 to 150 characters");
  return value.trim();
}
app.post("/graphql", async (req, res) => {
  const code = req.get("Authorization") || "";
  function current() {
    const board = sql("SELECT name FROM boards WHERE code=?").get(code);
    if (!board) throw Error("Invalid board key");
    return board;
  }
  const rootValue = {
    create({ name }) {
      const id = key();
      sql("INSERT INTO boards VALUES(?,?)").run(id, clean(name));
      return id;
    },
    board() {
      return {
        ...current(),
        tasks: sql("SELECT * FROM tasks WHERE board=? ORDER BY id DESC").all(
          code,
        ),
      };
    },
    add({ title, owner, due }) {
      current();
      if (due && !/^\d{4}-\d\d-\d\d$/.test(due)) throw Error("Invalid date");
      return sql(
        "INSERT INTO tasks(board,title,owner,due) VALUES(?,?,?,?)",
      ).run(code, clean(title), clean(owner), due).lastInsertRowid;
    },
    move({ id, status }) {
      if (status < 0 || status > 2) throw Error("Unknown stage");
      return !!sql("UPDATE tasks SET status=? WHERE board=? AND id=?").run(
        status,
        code,
        id,
      ).changes;
    },
    remove({ id }) {
      return !!sql("DELETE FROM tasks WHERE board=? AND id=?").run(code, id)
        .changes;
    },
  };
  res.json(
    await graphql({
      schema,
      rootValue,
      source: req.body.query,
      variableValues: req.body.variables,
    }),
  );
});
if (!process.env.NODE_TEST_CONTEXT)
  app.listen(3200, process.env.HOST || "127.0.0.1");
