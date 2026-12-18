const { createApp } = require('./app');
const { connectDB } = require('./db');

const port = process.env.PORT || 5000;
const app = createApp();

connectDB()
  .then(() => console.log('MongoDB connected'))
  .catch((e) => console.error('MongoDB connection failed:', e.message));

app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
