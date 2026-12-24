/* Fungsi Vercel untuk /api/ai/*. Isinya sama dengan server.js, tetapi hanya untuk akun yang sudah masuk. */
import web from '../../server.js';
import { createAppApi } from '../../server/app-api.mjs';

const api = createAppApi({ hosted: true });
export default web.createRequestHandler({ hosted: true, authorize: req => api.authorizeAi(req) });
