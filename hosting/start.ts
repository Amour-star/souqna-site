import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createApp} from './server.js';

// Built to build/start.js, next to dist/.
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = process.env.PORT || 3000;

createApp(dist).listen(port, () => console.log(`Souqna listening on ${port}`));
