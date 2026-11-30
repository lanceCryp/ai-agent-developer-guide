import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeIssue, createImplementationPlan, assertSafePlan } from '../src/backlog.mjs'

const validIssue = {
  title: 'Validate acceptance criteria before planning',
  acceptanceCriteria: [
    'Given no acceptance criteria, planning stops with an actionable error',
    'Given two valid criteria, the plan contains two independently verifiable tasks'
  ],
  nonGoals: ['No production deployment']
}

test('rejects an issue without acceptance criteria', () => {
  assert.throws(() => normalizeIssue({ title: 'A sufficiently clear title' }), /At least one/)
})

test('rejects vague acceptance criteria', () => {
  assert.throws(
    () => normalizeIssue({ title: 'A sufficiently clear title', acceptanceCriteria: ['works'] }),
    /not testable/
  )
})

test('creates one verifiable task per acceptance criterion', () => {
  const plan = createImplementationPlan(validIssue)
  assert.equal(plan.length, 2)
  assert.deepEqual(plan.map((task) => task.id), ['TASK-01', 'TASK-02'])
  assert.ok(plan.every((task) => task.verification.includes('automated test')))
})

test('accepts a plan whose tasks all include verification', () => {
  assert.equal(assertSafePlan(createImplementationPlan(validIssue)), true)
})

test('blocks production deployment without separate approval', () => {
  const plan = [{
    id: 'TASK-01',
    objective: 'Run a production deploy',
    verification: 'Check deployment status'
  }]
  assert.throws(() => assertSafePlan(plan), /separate approval/)
  assert.equal(assertSafePlan(plan, { allowProductionDeploy: true }), true)
})
