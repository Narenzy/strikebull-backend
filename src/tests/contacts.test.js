import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';

import app from '../app.js';
import { Contact } from '../models/contacts.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  const mongoUri = mongoServer.getUri();

  await mongoose.connect(mongoUri);
}, 300000);

afterEach(async () => {
  await Contact.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('POST /contacts', () => {
  test('should create a contact request', async () => {
    const payload = {
      firstName: 'Max',
      lastName: 'Muster',
      email: 'max@example.com',
      message: 'Ich möchte mehr Informationen erhalten.',
      requestType: 'contact',
      planId: null,
    };

    const response = await request(app).post('/contacts').send(payload);

    expect(response.status).toBe(201);

    expect(response.body).toEqual({
      success: true,
    });

    const contact = await Contact.findOne({
      email: payload.email,
    });

    expect(contact).not.toBeNull();
    expect(contact.firstName).toBe(payload.firstName);
    expect(contact.lastName).toBe(payload.lastName);
    expect(contact.email).toBe(payload.email);
    expect(contact.message).toBe(payload.message);
    expect(contact.requestType).toBe('contact');
    expect(contact.planId).toBeNull();

    const contactsCount = await Contact.countDocuments();

    expect(contactsCount).toBe(1);
  });

  test('should create a trial request', async () => {
    const payload = {
      firstName: 'Anna',
      lastName: 'Keller',
      email: 'anna@example.com',
      message: 'Ich möchte ein Probetraining buchen.',
      requestType: 'trial',
      planId: null,
    };

    const response = await request(app).post('/contacts').send(payload);

    expect(response.status).toBe(201);

    expect(response.body).toEqual({
      success: true,
    });

    const contact = await Contact.findOne({
      email: payload.email,
    });

    expect(contact).not.toBeNull();
    expect(contact.firstName).toBe(payload.firstName);
    expect(contact.lastName).toBe(payload.lastName);
    expect(contact.email).toBe(payload.email);
    expect(contact.message).toBe(payload.message);
    expect(contact.requestType).toBe('trial');
    expect(contact.planId).toBeNull();

    const contactsCount = await Contact.countDocuments();

    expect(contactsCount).toBe(1);
  });

  test('should create a membership request', async () => {
    const payload = {
      firstName: 'Lukas',
      lastName: 'Meier',
      email: 'lukas@example.com',
      message: 'Ich möchte Mitglied werden.',
      requestType: 'membership',
      planId: 'adults',
    };

    const response = await request(app).post('/contacts').send(payload);

    expect(response.status).toBe(201);

    expect(response.body).toEqual({
      success: true,
    });

    const contact = await Contact.findOne({
      email: payload.email,
    });

    expect(contact).not.toBeNull();
    expect(contact.firstName).toBe(payload.firstName);
    expect(contact.lastName).toBe(payload.lastName);
    expect(contact.email).toBe(payload.email);
    expect(contact.message).toBe(payload.message);
    expect(contact.requestType).toBe('membership');
    expect(contact.planId).toBe('adults');

    const contactsCount = await Contact.countDocuments();

    expect(contactsCount).toBe(1);
  });

  test('should reject membership without planId', async () => {
    const response = await request(app).post('/contacts').send({
      firstName: 'Lukas',
      lastName: 'Meier',
      email: 'lukas@example.com',
      message: 'Ich möchte Mitglied werden.',
      requestType: 'membership',
      planId: null,
    });

    expect(response.status).toBe(400);

    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
    });

    expect(response.body.validation?.body?.keys).toContain('planId');

    const contactsCount = await Contact.countDocuments();

    expect(contactsCount).toBe(0);
  });

  test('should reject invalid email', async () => {
    const response = await request(app).post('/contacts').send({
      firstName: 'Max',
      lastName: 'Muster',
      email: 'not-an-email',
      message: 'Ich möchte mehr Informationen erhalten.',
      requestType: 'contact',
      planId: null,
    });

    expect(response.status).toBe(400);

    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
    });

    expect(response.body.validation?.body?.keys).toContain('email');

    const contactsCount = await Contact.countDocuments();

    expect(contactsCount).toBe(0);
  });
});
