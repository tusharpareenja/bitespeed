import { Router } from 'express';
import * as contactController from '../controllers/contact.controller';

const router = Router();
router.post('/identify', contactController.identify);

export default router;
