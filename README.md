# Job board

A small, dependency-free Node app built from the supplied job board. All listings and companies are fictional.

## Run locally

With Node 20 or newer, open a terminal in the folder containing `package.json` and run `npm start`. Open http://localhost:3000. Run `npm test` to run the starter tests and saved-jobs API tests with Node's built-in test runner. Tests use temporary files and an available local port.

## Saved jobs

Select **Save** on a listing to add it to **Saved jobs**. Search filters the catalogue while the saved list stays visible. Select **Remove** to take a listing off the list. Reloading the page or restarting the server preserves both changes.

| Request | Result |
| --- | --- |
| `GET /api/saved` | Returns an array of full job records in the order saved. |
| `POST /api/saved` with `{"jobId":"j2"}` | Returns the job with 201 on first save and 200 on a repeat. |
| `DELETE /api/saved/j2` | Returns 204, including when this known job was already removed. |

Unknown job IDs return 404. Malformed JSON and missing or invalid IDs return 400 with an error message.

**Decision.** The server stores an ordered array of IDs in `saved.json` beside the server file. The catalogue remains the source for job details. For this small, single-process app, synchronous file updates prevent overlapping requests from losing changes. Each update replaces the file by renaming a completed temporary file.

**Next step.** The board currently has one shared list. Before hosting it for multiple students, give each visitor a separate saved list and test that one visitor's changes stay private.

