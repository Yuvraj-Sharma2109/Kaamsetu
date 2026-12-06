import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateShiftPayout,
  computeOverallExperience,
  formatAadhaarNumber,
  getMatchingJobsForWorker,
  isValidAadhaarNumber,
  isValidIndianPhone,
  normalizePhoneDigits,
  sanitizeOtpInput,
} from './workerFlow';
import type { AdditionalWorkRequest, Job } from '../types';

test('phone validation and normalization', () => {
  assert.equal(normalizePhoneDigits('+91 98765 43210'), '9876543210');
  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('98765'), false);
});

test('Aadhaar formatting and validation', () => {
  assert.equal(formatAadhaarNumber('542189049012'), '5421 8904 9012');
  assert.equal(formatAadhaarNumber('5421-8904-9012999'), '5421 8904 9012');
  assert.equal(isValidAadhaarNumber('5421 8904 9012'), true);
  assert.equal(isValidAadhaarNumber('5421 8904'), false);
});

test('OTP sanitization strips non-digits and clamps length', () => {
  assert.equal(sanitizeOtpInput('4a8b1c2d9', 4), '4812');
  assert.equal(sanitizeOtpInput('618499', 6), '618499');
});

test('computeOverallExperience returns highest experience across selected trades', () => {
  assert.equal(computeOverallExperience(['mason', 'painter'], { mason: '7', painter: '3' }), 7);
  assert.equal(computeOverallExperience(['carpenter'], {}), 0);
});

test('calculateShiftPayout includes only approved and confirmed additional work', () => {
  const requests: AdditionalWorkRequest[] = [
    {
      id: '1',
      description: 'Extra plaster',
      evidence: [],
      suggestedLabourMin: 200,
      suggestedLabourMax: 300,
      proposedLabour: 250,
      materialEstimate: 100,
      status: 'approved',
      createdAt: '2026-01-01T00:00:00Z',
      confirmedAt: '2026-01-01T01:00:00Z',
    },
    {
      id: '2',
      description: 'Pending extra',
      evidence: [],
      suggestedLabourMin: 100,
      suggestedLabourMax: 150,
      proposedLabour: 120,
      materialEstimate: 50,
      status: 'pending',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];
  const result = calculateShiftPayout(950, requests);
  assert.deepEqual(result, {
    basePay: 950,
    additionalLabour: 250,
    materialsReimbursement: 100,
    labourPayout: 1200,
    totalPayable: 1300,
  });
});

test('getMatchingJobsForWorker filters by worker trades, excludes active/queued, and sorts by distance', () => {
  const mockJobs = [
    { id: 'j1', trade: 'mason', distanceKm: 2.6 },
    { id: 'j2', trade: 'electrician', distanceKm: 0.9 },
    { id: 'j3', trade: 'painter', distanceKm: 1.1 },
    { id: 'j4', trade: 'mason', distanceKm: 1.4 },
  ] as Job[];

  const matches = getMatchingJobsForWorker(
    mockJobs,
    { primaryTrade: 'mason', secondaryTrades: ['painter'] },
    ['j4'],
  );
  assert.deepEqual(
    matches.map((job) => job.id),
    ['j3', 'j1'],
  );
});
