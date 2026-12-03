// These are the exact public identifiers of the official development fixture,
// not verified mailboxes. Other Gmail addresses retain normal SMTP delivery.
export function isOfficialFixtureRecipient(email: string): boolean {
  return /^sancodemo\.(?:admin|btc(?:\.(?:hutech|uef|huit|hcmute))?|t(?:0[1-9]|1[0-9]|2[0-4])\.(?:captain|player(?:0[1-9]|1[0-9]|20))|referee(?:0[1-9]|1[0-2])|viewer0[12])@gmail\.com$/i.test(email.trim());
}
