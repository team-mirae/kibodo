import { fromBase64Url, toBase64Url } from "./base64url.ts";

/*
 * A minimal WebAuthn client speaking the JSON shapes of the server
 * (PublicKeyCredentialCreationOptionsJSON and friends), so that no
 * extra browser library is needed.
 */

type DescriptorJSON = {
  readonly id: string;
  readonly type: "public-key";
  readonly transports?: readonly string[];
};

export type CreationOptionsJSON = {
  readonly challenge: string;
  readonly rp: PublicKeyCredentialRpEntity;
  readonly user: {
    readonly id: string;
    readonly name: string;
    readonly displayName: string;
  };
  readonly pubKeyCredParams: readonly PublicKeyCredentialParameters[];
  readonly timeout?: number;
  readonly excludeCredentials?: readonly DescriptorJSON[];
  readonly authenticatorSelection?: AuthenticatorSelectionCriteria;
  readonly attestation?: AttestationConveyancePreference;
  readonly extensions?: AuthenticationExtensionsClientInputs;
};

export type RequestOptionsJSON = {
  readonly challenge: string;
  readonly timeout?: number;
  readonly rpId?: string;
  readonly allowCredentials?: readonly DescriptorJSON[];
  readonly userVerification?: UserVerificationRequirement;
  readonly extensions?: AuthenticationExtensionsClientInputs;
  /** WebAuthn Level 3 hints, ignored by browsers that do not know them. */
  readonly hints?: readonly string[];
};

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    navigator.credentials != null
  );
}

function descriptor({
  id,
  type,
  transports,
}: DescriptorJSON): PublicKeyCredentialDescriptor {
  return {
    id: fromBase64Url(id),
    type,
    transports: transports as AuthenticatorTransport[] | undefined,
  };
}

export function toCreationOptions(
  json: CreationOptionsJSON,
): PublicKeyCredentialCreationOptions {
  return {
    ...json,
    challenge: fromBase64Url(json.challenge),
    user: { ...json.user, id: fromBase64Url(json.user.id) },
    pubKeyCredParams: [...json.pubKeyCredParams],
    excludeCredentials: json.excludeCredentials?.map(descriptor),
  };
}

export function toRequestOptions(
  json: RequestOptionsJSON,
): PublicKeyCredentialRequestOptions {
  return {
    ...json,
    challenge: fromBase64Url(json.challenge),
    allowCredentials: json.allowCredentials?.map(descriptor),
  } as PublicKeyCredentialRequestOptions;
}

export async function startRegistration(
  options: CreationOptionsJSON,
): Promise<unknown> {
  const credential = (await navigator.credentials.create({
    publicKey: toCreationOptions(options),
  })) as PublicKeyCredential | null;
  if (credential == null) {
    throw new Error("No credential was created.");
  }
  const response = credential.response as AuthenticatorAttestationResponse;
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: toBase64Url(response.clientDataJSON),
      attestationObject: toBase64Url(response.attestationObject),
      transports: response.getTransports?.() ?? [],
    },
  };
}

export async function startAuthentication(
  options: RequestOptionsJSON,
): Promise<unknown> {
  const credential = (await navigator.credentials.get({
    publicKey: toRequestOptions(options),
  })) as PublicKeyCredential | null;
  if (credential == null) {
    throw new Error("No credential was selected.");
  }
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: toBase64Url(response.clientDataJSON),
      authenticatorData: toBase64Url(response.authenticatorData),
      signature: toBase64Url(response.signature),
      userHandle:
        response.userHandle != null
          ? toBase64Url(response.userHandle)
          : undefined,
    },
  };
}
