'use strict';

/* Fungsi Vercel untuk /api/ai/status, /scan-nota, /ask, dan /analyze-bank. Isinya sama dengan server.js. */
const { createRequestHandler } = require('../../server.js');

module.exports = createRequestHandler({ hosted: true });
