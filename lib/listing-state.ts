// Where a listing stands for its owner, in one word.
export type ListingState = 'online' | 'review' | 'refused' | 'hidden' | 'rented' | 'closed';

export function listingState(p: any): ListingState {
  if (p.approvalStatus === 'rejected') return 'refused';
  if (p.availability === 'rented') return 'rented';
  if (p.availability === 'sold') return 'closed';
  // Hidden by its owner, or never put online
  if (p.isActive === false || p.availability === 'draft') return 'hidden';
  if (p.approvalStatus === 'pending' || p.availability === 'pending') return 'review';
  return 'online';
}
