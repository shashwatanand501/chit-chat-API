import createApp from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function main(params) {
    await connectDB();
    const app = createApp();
    const server = app.listen(env.PORT, '0.0.0.0', () =>
        console.log(`API on: ${env.PORT}`)
    );
    for (const sig of ['SIGINT','SIGTERM']){
        process.on(sig, () => server.close(() => process.exit(0)));
    }
}

main().catch((e) => {console.error(e); process.exit(1);})


// Listens for operating system termination signals:

// SIGINT (Signal Interrupt): Triggered when you press Ctrl + C in your terminal.

// SIGTERM (Signal Terminate): Sent by container orchestrators like Docker, Kubernetes, or hosting providers when scaling down or deploying a new version.

// server.close(...): Stops accepting new incoming HTTP requests while allowing currently active requests to finish processing before shutting down.

// process.exit(0): Once all active connections close cleanly, exits the Node process with status code 0 (Success).