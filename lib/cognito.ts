const REGION = process.env.NEXT_PUBLIC_COGNITO_REGION ?? "us-east-1";
const CLIENT_ID = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID ?? "";
const COGNITO_ENDPOINT = `https://cognito-idp.${REGION}.amazonaws.com/`;

export interface CognitoTokens {
  idToken: string;
  accessToken: string;
  refreshToken: string;
}

// Llama a la API pública de Cognito directo (fetch plano, sin AWS SDK en el bundle) -- el App Client
// no tiene secret (SPA pública, AWS-2), así que USER_PASSWORD_AUTH/REFRESH_TOKEN_AUTH no necesitan firma.
async function invokeCognito<T>(target: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(COGNITO_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/x-amz-json-1.1",
      "x-amz-target": `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message ?? data.__type ?? "Error de autenticación");
  }
  return data as T;
}

export async function login(email: string, password: string): Promise<CognitoTokens> {
  const result = await invokeCognito<{
    AuthenticationResult: { IdToken: string; AccessToken: string; RefreshToken: string };
  }>("InitiateAuth", {
    AuthFlow: "USER_PASSWORD_AUTH",
    ClientId: CLIENT_ID,
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });

  return {
    idToken: result.AuthenticationResult.IdToken,
    accessToken: result.AuthenticationResult.AccessToken,
    refreshToken: result.AuthenticationResult.RefreshToken,
  };
}

export async function refreshSession(refreshToken: string): Promise<Pick<CognitoTokens, "idToken" | "accessToken">> {
  const result = await invokeCognito<{
    AuthenticationResult: { IdToken: string; AccessToken: string };
  }>("InitiateAuth", {
    AuthFlow: "REFRESH_TOKEN_AUTH",
    ClientId: CLIENT_ID,
    AuthParameters: { REFRESH_TOKEN: refreshToken },
  });

  return { idToken: result.AuthenticationResult.IdToken, accessToken: result.AuthenticationResult.AccessToken };
}
