import { Amplify } from "aws-amplify";

// Connects Amplify to our Cognito user pool. This runs once, when main.tsx
// imports this file, before any sign-in code runs.
Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: import.meta.env.VITE_USER_POOL_ID,
      userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID,
      loginWith: { email: true },
      signUpVerificationMethod: "code",
    },
  },
});
