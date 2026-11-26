const mongoose = require('mongoose');
const { port, mongoUri, nodeEnv } = require('./config/env');
const app = require('./app');

mongoose
  .connect(mongoUri)
  .then(() => {
    app.listen(port, () => console.log(`API up on :${port} (${nodeEnv})`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
