import type { Request, Response } from 'express';
import { handleHealth } from '../server/routes';

export default function handler(req: Request, res: Response) {
  return handleHealth(req, res);
}
