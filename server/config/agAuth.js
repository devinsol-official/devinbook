// Embedded RS256 public key for verifying AutoGeneratic Blog Automation JWTs.
// Public keys are non-secret and safe to commit.

const AG_JWT_PUBLIC_KEY = "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArPPGqWWgItFewPDHuP3o\njVcF3PrIrRXdiE1QYPTMq7xePODKqmfuARY43mQCNGTBHpWQwwjOSvT0TS3K8Nxc\nJMNU0doLPp7AMLQDm6kJCUqKp1T4+CdB3tHV3GjOFsU1buZJy9vVMicWFg+53hl8\nObxyoIQNHmyEnW1z7xMEXk9qpaLauawxEUDjQkYYcbCyzA49aPXP1YEe7nfAYeKp\nnKEwlaheXRi8ptqN0UfJOd8angDsSMpBVs3ofpzr5XATGbzP+L1Y3bEVUkYQsJlC\ng7FuZPUWC5ytNGZMAXrrq68gASiQCO3gCcjuFjgCehtYiL7wVlbnFx5OF5+cKdCw\n+QIDAQAB\n-----END PUBLIC KEY-----\n";

const AG_JWT_ISSUER = "autogeneratic";
const AG_JWT_AUDIENCE = "https://devinbook.devinsol.com";
const AG_JWT_SUBJECT = "blog-automation";

module.exports = {
  AG_JWT_PUBLIC_KEY,
  AG_JWT_ISSUER,
  AG_JWT_AUDIENCE,
  AG_JWT_SUBJECT,
};
