const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ENTRY_HTML = path.join(__dirname, 'Gebeya.html');

app.get('/', (_req, res) => {
  res.sendFile(ENTRY_HTML);
});

app.get('/Gebeya.html', (_req, res) => {
  res.sendFile(ENTRY_HTML);
});

app.listen(PORT, HOST, () => {
  console.log(`GEBEYA server listening on http://${HOST}:${PORT}`);
});
