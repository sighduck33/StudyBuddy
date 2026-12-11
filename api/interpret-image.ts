import express, { type Request, type Response } from 'express';
import { handleInterpretImage } from '../server/routes';

const app = express();
app.use(express.json({ limit: '14mb' }));
app.post('/api/interpret-image', handleInterpretImage);
app.post('/', handleInterpretImage);

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
