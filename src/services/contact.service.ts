import { LinkPrecedence } from '@prisma/client';
import type { Contact } from '../models/contact.model';
import type { IdentifyResponse } from '../models/contact.model';
import * as contactRepository from '../repositories/contact.repository';

async function resolvePrimary(contact: Contact): Promise<Contact> {
  if (contact.linkPrecedence === LinkPrecedence.primary) return contact;
  if (!contact.linkedId) return contact;
  const linked = await contactRepository.findAllByLinkedIdOrId(contact.linkedId);
  const parent = linked.find((c) => c.id === contact.linkedId);
  if (!parent) return contact;
  return resolvePrimary(parent as Contact);
}

export async function identifyContact(
  email?: string,
  phoneNumber?: string
): Promise<IdentifyResponse> {
  const matches = await contactRepository.findByEmailOrPhone(email, phoneNumber);

  if (matches.length === 0) {
    const newContact = await contactRepository.createContact({
      email: email ?? null,
      phoneNumber: phoneNumber ?? null,
      linkedId: null,
      linkPrecedence: LinkPrecedence.primary,
    });
    const emails = [newContact.email].filter(Boolean) as string[];
    const phoneNumbers = [newContact.phoneNumber].filter(Boolean) as string[];
    return {
      primaryContactId: newContact.id,
      emails,
      phoneNumbers,
      secondaryContactIds: [],
    };
  }

  const primaryCandidates = await Promise.all(
    matches.map((m) => resolvePrimary(m as Contact))
  );
  const uniquePrimaries = Array.from(
    new Map(primaryCandidates.map((p) => [p.id, p])).values()
  );

  let primaryId: number;
  if (uniquePrimaries.length === 1) {
    primaryId = uniquePrimaries[0].id;
  } else {
    const sorted = uniquePrimaries.sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );
    const older = sorted[0];
    const newer = sorted[1];
    primaryId = older.id;
    await contactRepository.updateContactToSecondary(newer.id, older.id);
    await contactRepository.updateLinkedId(newer.id, older.id);
  }

  const cluster = await contactRepository.findAllByLinkedIdOrId(primaryId);
  const primary = cluster.find((c) => c.linkPrecedence === LinkPrecedence.primary)!;
  const secondaries = cluster.filter((c) => c.linkPrecedence === LinkPrecedence.secondary);

  const existingEmails = new Set(cluster.map((c) => c.email).filter(Boolean) as string[]);
  const existingPhones = new Set(
    cluster.map((c) => c.phoneNumber).filter(Boolean) as string[]
  );

  const hasNewEmail = email && !existingEmails.has(email);
  const hasNewPhone = phoneNumber && !existingPhones.has(phoneNumber);
  if (hasNewEmail || hasNewPhone) {
    await contactRepository.createContact({
      email: hasNewEmail ? email! : null,
      phoneNumber: hasNewPhone ? phoneNumber! : null,
      linkedId: primaryId,
      linkPrecedence: LinkPrecedence.secondary,
    });
  }

  const fullCluster = await contactRepository.findAllByLinkedIdOrId(primaryId);
  const primaryContact = fullCluster.find(
    (c) => c.linkPrecedence === LinkPrecedence.primary
  )!;
  const secondaryContacts = fullCluster.filter(
    (c) => c.linkPrecedence === LinkPrecedence.secondary
  );

  const emails = [
    primaryContact.email,
    ...secondaryContacts.map((c) => c.email),
  ].filter(Boolean) as string[];
  const uniqueEmails = Array.from(new Set(emails));

  const phoneNumbers = [
    primaryContact.phoneNumber,
    ...secondaryContacts.map((c) => c.phoneNumber),
  ].filter(Boolean) as string[];
  const uniquePhoneNumbers = Array.from(new Set(phoneNumbers));

  return {
    primaryContactId: primaryContact.id,
    emails: uniqueEmails,
    phoneNumbers: uniquePhoneNumbers,
    secondaryContactIds: secondaryContacts.map((c) => c.id),
  };
}
