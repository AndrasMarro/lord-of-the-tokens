/**
 * Contact details of the operator for the imprint page and the privacy notice.
 * Fill these in: once `name` and `email` are set, the "Imprint" footer link and the page appear on their own.
 * While they are empty nothing is shown, so no placeholder text ever goes live.
 */
export const IMPRINT = {
  name: "", // full name of the operator
  street: "", // street and number
  city: "", // postcode and city
  country: "", // e.g. "Switzerland"
  email: "", // a mailbox you read
};

export const imprintReady = () => Boolean(IMPRINT.name.trim() && IMPRINT.email.trim());
