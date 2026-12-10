import { Project, ProjectStatus } from '../types';

export const QUOTE_STATUSES: ProjectStatus[] = [
  ProjectStatus.QUOTE,
  ProjectStatus.DRAFT,
  ProjectStatus.SUBMISSION_SENT,
  ProjectStatus.SUBMISSION_ACCEPTED,
  ProjectStatus.CONTRACT_SENT
];

export const BUILDER_ONLY_STATUSES: ProjectStatus[] = [
  ProjectStatus.DRAFT,
  ProjectStatus.QUOTE,
  ProjectStatus.SUBMISSION_SENT
];

export const isCancelledQuote = (p: Project): boolean => {
  if (p.status !== ProjectStatus.CANCELLED) return false;
  if (p.cancelledFrom === 'quote') return true;
  if (p.cancelledFrom === 'project') return false;

  const hasProjectExecutionData =
    (p.payments && p.payments.length > 0) ||
    (p.expenses && p.expenses.length > 0) ||
    (p.teamMembers && p.teamMembers.length > 0) ||
    (p.documents &&
      p.documents.some(
        d =>
          d.category === 'Contrat Signé' ||
          d.category === 'Facture Interne' ||
          d.category === 'Facture Externe'
      ));

  return !hasProjectExecutionData;
};

export const isQuoteRecord = (p: Project): boolean => {
  return QUOTE_STATUSES.includes(p.status) || isCancelledQuote(p);
};
