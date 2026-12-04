export const setAuthToken = (token: string | null) => {
  if (token) {
    localStorage.setItem('jwtToken', token);
  } else {
    localStorage.removeItem('jwtToken');
  }
};

export const setApiKeyCredentials = (keyId: string | null, keySecret: string | null) => {
  if (keyId && keySecret) {
    localStorage.setItem('apiKeyId', keyId);
    localStorage.setItem('apiKeySecret', keySecret);
  } else {
    localStorage.removeItem('apiKeyId');
    localStorage.removeItem('apiKeySecret');
  }
};
