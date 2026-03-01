import express from 'express';
import contactRoutes from './routes/contact.routes';
import { errorHandler } from './middlewares/errorHandler';

const app = express();
app.use(express.json());
app.use('/', contactRoutes);
app.use(errorHandler);

export default app;
