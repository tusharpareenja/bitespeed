import { Request, Response, NextFunction } from 'express';
import * as contactService from '../services/contact.service';

export async function identify(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, phoneNumber } = req.body;
    const contact = await contactService.identifyContact(email, phoneNumber);
    res.status(200).json(contact);
  } catch (err) {
    next(err);
  }
}
