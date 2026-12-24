/* Fungsi Vercel untuk /api/app/*: akun, pembukuan, cadangan. Butuh DATABASE_URL. */
import { createAppApi } from '../../server/app-api.mjs';

const api = createAppApi({ hosted: true });
export default (req, res) => api.handle(req, res);
