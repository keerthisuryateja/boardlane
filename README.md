# Boardlane

A small project board with three stages, assignees, due dates and filtering. Create a board, open Invite teammates and share the key with a collaborator. Try joining from a second tab. Changes refresh every six seconds.

## Run

Use Node.js 24 or later. Run `npm ci`, then `npm start`. Open http://127.0.0.1:3200. Run `npm test` for the client build and API tests.

## Docker

```sh
docker build -t boardlane .
docker run --rm -p 127.0.0.1:3200:3200 -v boarddata:/data boardlane
```

## Design

React and TypeScript client with an Express GraphQL endpoint at /graphql. The create mutation returns a random board key. Send that key as the Authorization header to query board or mutate tasks with add, move and remove. SQLite indexes tasks by board and status.

Anyone holding a key can edit that board. Assignees are labels. Use a trusted environment. Set HOST to a LAN interface for local collaboration and use TLS before exposing access beyond localhost.
