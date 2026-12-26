# Qubit 3

A quantum circuit IDE for Node 24. The React frontend uses Radix UI, Monaco, KaTeX and Lucide. The Node backend serves its built assets, a JSON API and a bounded simulation worker queue. SQLite is the default for personal work. PostgreSQL 17 is supported for server deployments. See ARCHITECTURE.md for the data model and numerical methods.

## Quick start

```sh
npm ci
npm run build
npm test
SECURE_COOKIES=false npm start
```

Open http://localhost:3000. Only turn secure cookies off for local HTTP development on a trusted machine. The server listens on all interfaces. Set PORT or DB_PATH as needed. For changes, run npm run dev alongside the Node process and refresh the browser. The source bundle includes the built frontend. Rebuild before deploying changes.

## Getting around

- /#home opens the landing page. /#dashboard shows recent circuits, folders and comparisons. Choose two runs of equal width to compare outcome frequencies and total variation distance.
- /#composer opens an example. Use + for another tab. The palette supports click placement and drag-and-drop. Drag existing gates to move them, starting from the first wire of a controlled operation. Shift-drag to pan and use the magnifiers to zoom. Select More for parameterized gates, reset, measurement and conditional X or Z. The meter at the end of a wire appends a measurement. Choose the classical control by matching wire index. The first qubit is the leftmost output bit.
- Ctrl or Command with K opens navigation, S saves, Enter samples, Z undoes and Shift Z redoes. Arrow keys step through columns. Play animates the steps. Focus mode expands the grid. Escape exits placement or focus.
- Analyze opens individual Bloch spheres, entropy, pair negativity, connected Z correlations, complex amplitudes, density and unitary matrices, and the timeline. The matrix views support up to five qubits without measurement. The pair graph supports nine. The timeline supports ten qubits and 32 occupied columns. State inspection is ideal. Noise affects final shots only.
- /#learn includes Bell pairs, interference, teleportation, and a two-site quantum walk, with executable exercises and API examples. /#docs has searchable guides. /#templates contains circuit starters.
- /#signup and /#login access the private library. Give each project a name and folder on first save. Subsequent edits autosave after 1.6 seconds of inactivity. Wait for saving to finish before closing. An active tab checks for server edits every two seconds. The version button restores from up to 50 previous snapshots. Open tabs, including unsaved edits, survive a reload of the same browser tab and are cleared on sign out. Closing the browser tab discards them. There are limits of 500 owned projects and 100 recent sampled runs per account.
- Share on a saved project lets its owner invite or remove editors by username and generate a replaceable, revocable read link. The link grants a copy of the latest saved circuit to any visitor who can reach the deployment. Host authentication still applies. Conflicts are explicit, with reload and copy options.

## Simulation boundaries

Up to 20 qubits, 512 operations and 512 columns, with at most nine measurement or reset operations. For n qubits and m measurements or resets the engine enforces n + m ≤ 21 and 2^(n+m) times the gate count ≤ 160 million. Measurement adds a branch and writes the matching classical bit. Reset returns a wire to zero. IFX and IFZ use the specified classical bit. Nonunitary circuits report a measurement ensemble with no single global amplitude vector.

For more than nine qubits the API returns up to 512 initial populated basis states plus sampled outcomes. The chart and table show at most 512 entries. CSV includes all returned entries. The coverage field in the detailed API gives retained exact probability mass. The API accepts up to 100,000 shots. The in-process worker queue times out jobs after 20 seconds. This is a teaching and experimentation environment, not a hardware calibration model.

## Code and hardware

Code opens Monaco. Edit OpenQASM and select Apply to circuit, or export Qiskit Python. Supported syntax includes one q register, a matching c register, indexed standard gate statements, decimal angles or simple pi multiples, measurement into the corresponding bit and single-bit conditional X and Z. Output uses OpenQASM 3 with column comments for layout. Some simple 2.0 syntax is accepted. General control flow, custom gate definitions outside those exported by Qubit, and arbitrary Python execution are unsupported.

Hardware downloads a Python runner for the current circuit. In a local virtual environment install the pinned packages from requirements-hardware.txt and run the downloaded file.

```sh
python -m pip install -r requirements-hardware.txt
python qubit_job.py
```

The default is local Aer. Real IBM Quantum use requires setting IBM_QUANTUM_TOKEN and IBM_QUANTUM_INSTANCE in your local environment. Choose a compatible backend and explicitly run python qubit_job.py --submit --backend NAME. This can consume credits. Retrieve a submitted job with python qubit_job.py --job ID. The script reverses the final classical mapping to match the workspace. Qiskit code alone uses its native ordering.

## Service configuration

The app works without external credentials. For integration, set APP_ORIGIN to the exact HTTPS origin without trailing slash. Use a secret manager for deployment. Do not commit .env files or store provider credentials in the client bundle.

- Google and GitHub each require an OAuth application with a redirect URI of APP_ORIGIN/api/oauth/google or APP_ORIGIN/api/oauth/github respectively. Set GOOGLE_ID and GOOGLE_SECRET or GITHUB_ID and GITHUB_SECRET. Available providers appear on the sign-in page. They create independent accounts. Manage provider password and two-factor security with the provider.
- Set SMTP_URL and MAIL_FROM to enable verification in Settings and password recovery from sign-in. Tokens expire after 15 minutes. An authenticator code is still required for protected accounts. Keep the TOTP secret in a safe location as there is no backup code flow.
- Create a simulation-only key in Settings. The Python client public/qubit_sdk.py uses only the standard library. Instantiate Qubit(url, key), then call run(2, [["H",0,0],["CX",1,0,1]], shots=1024). Keys can be rotated or revoked. The /#learn page shows HTTP examples. Requests share a 180-per-minute simulation quota per network peer.
- GET /healthz checks storage availability. Set METRICS_TOKEN for Prometheus access to GET /metrics with Authorization Bearer authentication. Monitor the request counters, process health and database independently. External monitoring and alerts are deployment responsibilities.

## PostgreSQL and Docker

For a local SQLite container use SECURE_COOKIES=false docker compose up -d --build. The named volume preserves /data. For PostgreSQL, supply a random URL-safe POSTGRES_PASSWORD and APP_ORIGIN to docker compose -f compose.production.yaml up -d --build. Both configurations publish the app to loopback only. Place it behind a TLS proxy with trusted edge quotas. An existing PostgreSQL database can also be used by passing DATABASE_URL directly to the Node process.

For an offline migration, stop writers, make a backup, create a fresh PostgreSQL database, set DATABASE_URL to that destination and run node migrate.js /path/to/source.sqlite. The command refuses a populated destination and leaves the SQLite source untouched. Sessions, pending authenticator enrollment and one-time tickets are omitted. The old unowned v1 circuits table remains offline.

Use node backup.js /path/to/new.sqlite for SQLite backups or pg_dump -Fc for PostgreSQL. Test restoration in an isolated database before replacing anything. Keep backups off-host and encrypted. Exclude sessions and pending tickets or invalidate them before exposing a restored service. This package does not provision hosting or scheduled backups.

## Verification

npm test runs 12 tests including numerical checks, session lifecycle, permissions, TOTP, API key revocation and stubbed email and OAuth transports. TEST_PG selects a separate disposable PostgreSQL URL for api.test.js and extended.test.js. Never use live account storage for integration tests. The included GitHub Actions configuration runs both database suites and builds the container.

For browser checks, install Python Playwright and Chromium at /usr/bin/chromium. Start a disposable server with DB_PATH=:memory: PORT=3001 SECURE_COOKIES=false npm start. Run python tests/browser.py 3001 and python tests/workspace.py 3001. They create test accounts and sample projects. The optional reference suite uses python tests/qiskit_reference.py after installing requirements-hardware.txt.
