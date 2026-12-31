import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
const values = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
const mount = (App) =>
  createRoot(document.getElementById("root")!).render(<App />);
const stages = ["To do", "In progress", "Done"];
function App() {
  const [board, set] = useState<any>(),
    [error, err] = useState(""),
    [filter, search] = useState("");
  async function query(query: string, variables = {}) {
    const res = await fetch("/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: sessionStorage.code || "",
      },
      body: JSON.stringify({ query, variables }),
    });
    const { errors, data } = await res.json();
    if (errors) throw Error(errors[0].message);
    return data;
  }
  async function refresh() {
    const data = await query("{board{name tasks{id title owner due status}}}");
    set(data.board);
  }
  async function run(fn) {
    try {
      err("");
      await fn();
      await refresh();
    } catch (e) {
      err(e.message);
    }
  }
  useEffect(() => {
    if (sessionStorage.code) run(() => {});
    const timer = setInterval(() => {
      if (sessionStorage.code) refresh().catch((e) => err(e.message));
    }, 6000);
    return () => clearInterval(timer);
  }, []);
  return (
    <main>
      <header>
        <strong>Boardlane</strong>
        {board && (
          <button
            className="light"
            onClick={() => {
              sessionStorage.removeItem("code");
              location.reload();
            }}
          >
            Leave board
          </button>
        )}
      </header>
      <small>TEAM WORKSPACE</small>
      <h1>{board?.name || "Plan your next sprint."}</h1>
      <p role="alert" className="error">
        {error}
      </p>
      {!board ? (
        <div className="grid">
          <section>
            <h2>Start a project</h2>
            <form
              onSubmit={(e) => {
                const v = values(e);
                run(async () => {
                  sessionStorage.code = (
                    await query(
                      "mutation($name:String!){create(name:$name)}",
                      v,
                    )
                  ).create;
                });
              }}
            >
              <input name="name" required placeholder="Project name" />
              <button>Create board</button>
            </form>
          </section>
          <section>
            <h2>Join your team</h2>
            <form
              onSubmit={(e) => {
                sessionStorage.code = String(values(e).key).trim();
                run(() => {});
              }}
            >
              <input required name="key" placeholder="Private board key" />
              <button>Join</button>
            </form>
          </section>
        </div>
      ) : (
        <>
          <details>
            <summary>Invite teammates</summary>Anyone with this key can edit
            this board.
            <input
              readOnly
              onClick={(e) => e.currentTarget.select()}
              value={sessionStorage.code}
            />
          </details>
          <section>
            <form
              onSubmit={(e) => {
                const v = values(e),
                  f = e.currentTarget;
                run(async () => {
                  await query(
                    "mutation($title:String!,$owner:String!,$due:String!){add(title:$title,owner:$owner,due:$due)}",
                    v,
                  );
                  f.reset();
                });
              }}
            >
              <div className="grid">
                <input required name="title" placeholder="Task title" />
                <input required name="owner" placeholder="Assignee" />
                <input type="date" name="due" aria-label="Due date" />
              </div>
              <button>Add task</button>
            </form>
          </section>
          <input
            type="search"
            placeholder="Filter by task or teammate"
            onChange={(e) => search(e.target.value.toLowerCase())}
          />
          <div className="grid">
            {stages.map((name, status) => {
              const tasks = board.tasks.filter(
                (t) =>
                  t.status === status &&
                  (t.title + " " + t.owner).toLowerCase().includes(filter),
              );
              return (
                <div key={name}>
                  <h3>
                    {name} · {tasks.length}
                  </h3>
                  {!tasks.length && <small>No tasks here</small>}
                  {tasks.map((t) => (
                    <article key={t.id}>
                      <small>
                        {t.owner} · {t.due || "No deadline"}
                      </small>
                      <h3>{t.title}</h3>
                      <select
                        aria-label="Stage"
                        value={status}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          run(() =>
                            query(
                              "mutation($id:Int!,$status:Int!){move(id:$id,status:$status)}",
                              { id: t.id, status: next },
                            ),
                          );
                        }}
                      >
                        {stages.map((s, i) => (
                          <option key={s} value={i}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <br />
                      <br />
                      <button
                        className="light"
                        onClick={() =>
                          confirm("Delete task?") &&
                          run(() =>
                            query("mutation($id:Int!){remove(id:$id)}", {
                              id: t.id,
                            }),
                          )
                        }
                      >
                        Delete
                      </button>
                    </article>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
mount(App);
