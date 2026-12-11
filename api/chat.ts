import express, { type Request, type Response } from 'express';
import { handleChatStream } from '../server/routes';

const app = express();
app.use(express.json({ limit: '14mb' }));
app.post('/api/chat', handleChatStream);
app.post('/', handleChatStream);

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
