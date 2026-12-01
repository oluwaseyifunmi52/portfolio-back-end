import { test, describe } from 'node:test';
import assert from 'node:assert';
import { contactSchema, validateContact } from './contactValidation.js';
import { z } from 'zod';

describe('contactValidation', () => {
  test('accepts a valid submission', () => {
    const input = {
      name: 'John Doe',
      email: 'John.Doe@Example.com',
      subject: 'Hello there',
      message: 'This is a valid message with enough length',
    };
    const result = contactSchema.parse(input);
    assert.strictEqual(result.name, 'John Doe');
    assert.strictEqual(result.email, 'john.doe@example.com');
    assert.strictEqual(result.subject, 'Hello there');
    assert.strictEqual(result.message, 'This is a valid message with enough length');
  });

  test('rejects empty required fields', () => {
    assert.throws(() => contactSchema.parse({}), z.ZodError);
  });

  test('rejects name shorter than 2 characters', () => {
    assert.throws(() => contactSchema.parse({ name: 'A', email: 'a@b.com', subject: 'Hello world', message: 'This is long enough' }), z.ZodError);
  });

  test('rejects name longer than 100 characters', () => {
    assert.throws(() => contactSchema.parse({ name: 'A'.repeat(101), email: 'a@b.com', subject: 'Hello world', message: 'This is long enough' }), z.ZodError);
  });

  test('rejects invalid email', () => {
    assert.throws(() => contactSchema.parse({ name: 'John', email: 'not-an-email', subject: 'Hello world', message: 'This is long enough' }), z.ZodError);
  });

  test('rejects a single-space name (too short)', () => {
    assert.throws(() => contactSchema.parse({ name: ' ', email: 'a@b.com', subject: 'Hello world', message: 'This is long enough' }), z.ZodError);
  });

  test('rejects subject shorter than 5 characters', () => {
    assert.throws(() => contactSchema.parse({ name: 'John', email: 'a@b.com', subject: 'Hi', message: 'This is long enough' }), z.ZodError);
  });

  test('rejects subject longer than 200 characters', () => {
    assert.throws(() => contactSchema.parse({ name: 'John', email: 'a@b.com', subject: 'A'.repeat(201), message: 'This is long enough' }), z.ZodError);
  });

  test('rejects message shorter than 10 characters', () => {
    assert.throws(() => contactSchema.parse({ name: 'John', email: 'a@b.com', subject: 'Hello world', message: 'short' }), z.ZodError);
  });

  test('rejects message longer than 5000 characters', () => {
    assert.throws(() => contactSchema.parse({ name: 'John', email: 'a@b.com', subject: 'Hello world', message: 'A'.repeat(5001) }), z.ZodError);
  });

  test('trims leading/trailing whitespace from name, subject and message', () => {
    const result = contactSchema.parse({ name: '  John  ', email: 'a@b.com', subject: '  Hello  ', message: '  This is long enough  ' });
    assert.strictEqual(result.name, 'John');
    assert.strictEqual(result.subject, 'Hello');
    assert.strictEqual(result.message, 'This is long enough');
  });

  test('lowercases email', () => {
    const result = contactSchema.parse({ name: 'John', email: 'JOHN@Example.COM', subject: 'Hello world', message: 'This is long enough' });
    assert.strictEqual(result.email, 'john@example.com');
  });

  test('validateContact returns 400 with joined issue messages on invalid input', async () => {
    const req = { body: { name: 'A', email: 'bad', subject: 'x', message: 'tiny' } };
    let captured = null;
    const res = {
      status: (code) => {
        captured = { code };
        return { json: (body) => { captured.body = body; return res; } };
      },
    };
    let nextCalled = false;
    const result = await validateContact(req, res, () => { nextCalled = true; });
    assert.ok(!nextCalled, 'next should not be called on invalid input');
    assert.strictEqual(captured.code, 400);
    assert.strictEqual(captured.body.success, false);
    assert.ok(typeof captured.body.message === 'string' && captured.body.message.length > 0);
  });

  test('validateContact calls next and mutates req.body on valid input', async () => {
    const req = { body: { name: 'John Doe', email: 'a@b.com', subject: 'Hello world', message: 'This is long enough' } };
    let nextCalled = false;
    await validateContact(req, {}, () => { nextCalled = true; });
    assert.ok(nextCalled);
    assert.deepStrictEqual(req.body, { name: 'John Doe', email: 'a@b.com', subject: 'Hello world', message: 'This is long enough' });
  });
});
