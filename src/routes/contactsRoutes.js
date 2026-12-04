import { Router } from 'express';
import {
  getContacts,
  getContactById,
  createContact,
  deleteContact,
  updateContact,
  healthCheck,
} from '../controllers/contactsController.js';
import { celebrate } from 'celebrate';
import { createContactSchema } from '../validations/contactsValidation.js';
import { contactIdParamSchema } from '../validations/contactsValidation.js';
import { updateContactSchema } from '../validations/contactsValidation.js';
import { contactRateLimiter } from '../middleware/contactRateLimiter.js';
import { requireAdminApiKey } from '../middleware/requireAdminApiKey.js';

const router = Router();

router.get('/health', healthCheck);

router.get('/contacts', requireAdminApiKey, getContacts);

router.get(
  '/contacts/:contactId',
  requireAdminApiKey,
  celebrate(contactIdParamSchema),
  getContactById,
);

router.post(
  '/contacts',
  contactRateLimiter,
  celebrate(createContactSchema),
  createContact,
);

router.delete(
  '/contacts/:contactId',
  requireAdminApiKey,
  celebrate(contactIdParamSchema),
  deleteContact,
);

router.patch(
  '/contacts/:contactId',
  requireAdminApiKey,
  celebrate(updateContactSchema),
  updateContact,
);

export default router;
