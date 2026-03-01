import { LinkPrecedence } from '@prisma/client';
import { prisma } from '../config/db';

export async function findByEmailOrPhone(email?: string, phone?: string) {
  const conditions: { email?: string; phoneNumber?: string }[] = [];
  if (email) conditions.push({ email });
  if (phone) conditions.push({ phoneNumber: phone });
  if (conditions.length === 0) return [];
  return prisma.contact.findMany({
    where: { deletedAt: null, OR: conditions },
  });
}

export async function findAllByLinkedIdOrId(id: number) {
  return prisma.contact.findMany({
    where: {
      deletedAt: null,
      OR: [{ id }, { linkedId: id }],
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function createContact(params: {
  email: string | null;
  phoneNumber: string | null;
  linkedId: number | null;
  linkPrecedence: LinkPrecedence;
}) {
  return prisma.contact.create({
    data: params,
  });
}

export async function updateContactToSecondary(id: number, linkedId: number) {
  return prisma.contact.update({
    where: { id },
    data: {
      linkPrecedence: LinkPrecedence.secondary,
      linkedId,
    },
  });
}

export async function updateLinkedId(oldLinkedId: number, newLinkedId: number) {
  return prisma.contact.updateMany({
    where: { linkedId: oldLinkedId },
    data: { linkedId: newLinkedId },
  });
}
