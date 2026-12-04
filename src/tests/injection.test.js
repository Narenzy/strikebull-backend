import request from 'supertest';
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../models/contacts.js', () => ({
  Contact: {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
    findOneAndDelete: vi.fn(),
  },
}));

vi.mock('../services/emailService.js', () => ({
  sendContactEmails: vi.fn(),
}));

vi.mock('../middleware/contactRateLimiter.js', () => ({
  contactRateLimiter: (req, res, next) => next(),
}));

import app from '../app.js';
import { Contact } from '../models/contacts.js';
import { sendContactEmails } from '../services/emailService.js';

const validContact = {
  firstName: 'Max',
  lastName: 'Muster',
  email: 'max@example.com',
  message: 'This is a security test.',
  requestType: 'contact',
  planId: null,
};

describe('Contact API input security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('ADMIN_API_KEY', 'local-security-test-key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const expectRejected = async (payload) => {
    const response = await request(app).post('/contacts').send(payload);

    expect(response.status).toBe(400);
    expect(Contact.create).not.toHaveBeenCalled();
    expect(sendContactEmails).not.toHaveBeenCalled();
  };

  describe('Invalid input types', () => {
    test.each([
      ['firstName', { unexpected: 'value' }],
      ['lastName', ['Max', 'Muster']],
      ['email', { unexpected: 'value' }],
      ['message', { unexpected: 'value' }],
      ['firstName', 12345],
      ['requestType', ['contact']],
      ['planId', { unexpected: 'value' }],
    ])('rejects invalid type in %s', async (field, value) => {
      await expectRejected({
        ...validContact,
        [field]: value,
      });
    });
  });

  describe('Mass assignment protection', () => {
    test.each([
      ['role', 'admin'],
      ['isAdmin', true],
      ['password', 'test-password'],
      ['_id', '507f1f77bcf86cd799439011'],
      ['createdAt', '2026-01-01'],
      ['updatedAt', '2026-01-01'],
    ])('rejects unexpected field %s', async (field, value) => {
      await expectRejected({
        ...validContact,
        [field]: value,
      });
    });
  });

  describe('Input length validation', () => {
    test.each([
      ['firstName', 'A'.repeat(51)],
      ['lastName', 'A'.repeat(51)],
      ['message', 'A'.repeat(1001)],
      ['firstName', 'A'],
      ['lastName', 'A'],
      ['message', 'Short'],
    ])('rejects invalid length in %s', async (field, value) => {
      await expectRejected({
        ...validContact,
        [field]: value,
      });
    });
  });

  describe('NoSQL injection protection', () => {
    test.each([
      ['email', { $ne: null }],
      ['email', { $gt: '' }],
      ['firstName', { $regex: '.*' }],
      ['lastName', { $exists: true }],
      ['message', { $where: 'true' }],
      ['requestType', { $in: ['contact'] }],
      ['planId', { $ne: null }],
    ])('rejects MongoDB operators in %s', async (field, value) => {
      await expectRejected({
        ...validContact,
        [field]: value,
      });
    });

    test.each([
      { $set: { firstName: 'Modified' } },
      { $unset: { email: 1 } },
      { $rename: { email: 'otherEmail' } },
      { $inc: { counter: 1 } },
    ])('rejects unexpected MongoDB operators', async (operator) => {
      await expectRejected({
        ...validContact,
        ...operator,
      });
    });

    test('rejects MongoDB operators in contact updates', async () => {
      const response = await request(app)
        .patch('/contacts/507f1f77bcf86cd799439011')
        .set('x-admin-api-key', 'local-security-test-key')
        .send({
          $set: {
            firstName: 'Modified',
          },
        });

      expect(response.status).toBe(400);
      expect(Contact.findOneAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe('Business rules validation', () => {
    test('rejects an unknown request type', async () => {
      await expectRejected({
        ...validContact,
        requestType: 'invalid',
      });
    });

    test('rejects an unknown membership plan', async () => {
      await expectRejected({
        ...validContact,
        requestType: 'membership',
        planId: 'invalid-plan',
      });
    });

    test('rejects membership without a plan', async () => {
      await expectRejected({
        ...validContact,
        requestType: 'membership',
        planId: null,
      });
    });

    test('rejects a plan for a contact request', async () => {
      await expectRejected({
        ...validContact,
        planId: 'adults',
      });
    });

    test('rejects a plan for a trial request', async () => {
      await expectRejected({
        ...validContact,
        requestType: 'trial',
        planId: 'adults',
      });
    });
  });

  describe('Prototype pollution protection', () => {
    test.each(['__proto__', 'constructor', 'prototype'])(
      'rejects dangerous property %s',
      async (property) => {
        const payload = {
          ...validContact,
          [property]: {
            polluted: true,
          },
        };

        const response = await request(app)
          .post('/contacts')
          .set('Content-Type', 'application/json')
          .send(JSON.stringify(payload));

        expect(response.status).toBe(400);
        expect(Contact.create).not.toHaveBeenCalled();
        expect(sendContactEmails).not.toHaveBeenCalled();
        expect(Object.prototype.polluted).toBeUndefined();
      },
    );
  });

  describe('ObjectId validation', () => {
    test('rejects an invalid contact ID', async () => {
      const response = await request(app)
        .get('/contacts/invalid-id')
        .set('x-admin-api-key', 'local-security-test-key');

      expect(response.status).toBe(400);
      expect(Contact.findById).not.toHaveBeenCalled();
    });
  });
});
