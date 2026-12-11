import express, { type Request, type Response } from 'express';
import { handleVerifyMath } from '../server/routes';

const app = express();
app.use(express.json({ limit: '2mb' }));
app.post('/api/verify', handleVerifyMath);
app.post('/', handleVerifyMath);

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
