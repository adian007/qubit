# Qubit 3 architecture

The browser loads React with Radix UI and Lucide, a KaTeX lesson module, and a lazy Monaco module with a local worker. A tab holds its circuit, undo stack, output, server ID and revision. Independent tabs are mirrored to sessionStorage under a per-account key, without undo history or samples. The app confirms unsaved work on close. The hash routes support direct links without additional frontend infrastructure.

Frontend modules: `main.jsx` composes the app, `routes.js` lists pages and navigation, `header.jsx` renders the header and footer, `tabs.js` owns open tabs, `composer.jsx` edits one circuit, `wiregrid.jsx` draws it, `sync.js` polls and autosaves, and `api.js` is the HTTP client. Sync retries network, rate-limit and server errors with backoff and stops on conflicts or lost access.

## Simulation path

Express validates same-origin session writes or a scoped bearer token. The simulation queue runs up to two Node workers and queues up to 20 more jobs per instance. Each worker validates the operation list, then advances a complex Float64 state vector with q0 in the most significant bit. Measurement and reset split unnormalized branches. Interference is preserved inside each branch. Classical controls read the corresponding register bit. The worker sums branch probabilities and reduced Bloch vectors. A sampled run optionally flips each output bit independently or replaces a shot with a uniform outcome with the configured probability. Neither noise option modifies the ideal amplitudes.

For large registers the simulation retains the full state internally but returns the first 512 populated outcomes plus observed outcomes. Check coverage before treating a response as the entire distribution. Full single-qubit vectors are computed before truncation. Worker limits and the lack of durable queueing make this a bounded interactive service. Restarting loses in-flight work.

Pairwise negativity uses the reduced two-qubit partial transpose, with a real symmetric eigenvalue calculation. Correlations use the connected Z expectation. These are different quantities. The optional reference test checks all 33 unitary gate matrices at representative angles against Qiskit and OpenQASM 3. The hardware runner uses a reversed final measurement mapping to match Qubit's bit order.

## Storage and access

SQLite is the preview default. DATABASE_URL selects PostgreSQL. The tables store users, sessions, projects, runs, revisions, editor memberships, link digests, provider identities, security settings, simulation key digests and short-lived email tickets. Saving checks ownership or editor membership and the version number in one UPDATE. A trigger records the preceding snapshot in the same transaction and retains 50 revisions. The active editor polls every two seconds and only applies clean updates. A conflict offers reload or save-as-copy. Concurrent keystrokes are not merged. A read-only link retrieves the latest saved circuit as a detached copy. Key replacement or revocation invalidates old links.

Local passwords use salted scrypt. Authenticator enrollment requires a password and verification code. Used time steps cannot be replayed. Provider identities have separate user IDs and rely on provider authentication. Email tickets are single use and expire in 15 minutes. Sessions expire after seven days. Simulation keys are bearer credentials limited to simulation and unitary calls. Server responses containing account data are marked no-store.

## Operating boundary

Use TLS, access-controlled database storage, encrypted backups, and external monitoring. Protect TOTP seeds as secrets at rest. Production Compose places PostgreSQL on a private network and exposes only the app on loopback for a reverse proxy. Per-process request limits and queues do not coordinate between replicas. Configure edge quotas before public exposure. Run a single instance for schema setup. A managed public deployment, email delivery, federated provider credentials, and hardware billing are separate from the personal preview.
