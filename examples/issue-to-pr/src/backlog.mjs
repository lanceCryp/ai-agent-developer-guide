export function normalizeIssue(issue) {
  if (!issue || typeof issue.title !== 'string' || issue.title.trim().length < 8) {
    throw new Error('Issue title must contain at least 8 characters')
  }
  if (!Array.isArray(issue.acceptanceCriteria) || issue.acceptanceCriteria.length === 0) {
    throw new Error('At least one acceptance criterion is required')
  }

  const acceptanceCriteria = issue.acceptanceCriteria.map((criterion, index) => {
    if (typeof criterion !== 'string' || criterion.trim().length < 10) {
      throw new Error(`Acceptance criterion ${index + 1} is not testable`)
    }
    return criterion.trim()
  })

  return {
    title: issue.title.trim(),
    acceptanceCriteria,
    nonGoals: Array.isArray(issue.nonGoals) ? issue.nonGoals.map((item) => item.trim()) : []
  }
}

export function createImplementationPlan(issue) {
  const normalized = normalizeIssue(issue)
  return normalized.acceptanceCriteria.map((criterion, index) => ({
    id: `TASK-${String(index + 1).padStart(2, '0')}`,
    objective: criterion,
    verification: 'Add or update an automated test that demonstrates this criterion',
    approvalRequired: false
  }))
}

export function assertSafePlan(plan, { allowProductionDeploy = false } = {}) {
  if (!Array.isArray(plan) || plan.length === 0) {
    throw new Error('Implementation plan cannot be empty')
  }
  for (const task of plan) {
    if (!task.verification || task.verification.trim().length === 0) {
      throw new Error(`${task.id || 'Task'} has no verification step`)
    }
    const text = `${task.objective} ${task.verification}`.toLowerCase()
    if (!allowProductionDeploy && /production|prod deploy|生产部署/.test(text)) {
      throw new Error('Production changes require an explicit separate approval')
    }
  }
  return true
}
