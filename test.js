import test from "node:test";
import assert from "node:assert/strict";
process.env.DB = ":memory:";
const { app } = await import("./server.js");
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const post = async (path, body, token = "") => {
  const r = await fetch("http://127.0.0.1:" + server.address().port + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify(body),
  });
  return r.json();
};
test.after(() => server.close());
test("board access, transitions and isolation", async () => {
  const q = (query, code) => post("/graphql", { query }, code);
  const {
    data: { create: key },
  } = await q('mutation{create(name:"Demo")}');
  assert.equal(
    (await q('mutation{add(title:"Review",owner:"Alex",due:"")}', key)).data
      .add,
    1,
  );
  const change = "mutation{move(id:1,status:2)}";
  assert.equal((await q(change, "wrong")).data.move, false);
  assert.ok((await q(change, key)).data.move);
  assert.equal(
    (await q("{board{tasks{status}}}", key)).data.board.tasks[0].status,
    2,
  );
  assert.ok((await q("mutation{remove(id:1)}", key)).data.remove);
});
