// Turns Cognito / Amplify errors into messages a user can act on.
// Cognito puts the error type in `err.name`, e.g. "NotAuthorizedException".
export function authErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message : "";

  switch (name) {
    // Same message for both, so the form doesn't reveal which emails have accounts.
    case "NotAuthorizedException":
    case "UserNotFoundException":
      return "Incorrect email or password.";
    case "UsernameExistsException":
      return "An account with this email already exists. Try signing in.";
    case "InvalidPasswordException":
      // Cognito's text names the missing rule, e.g. "Password must have uppercase characters".
      return message.replace(/^Password did not conform with policy: /, "");
    case "CodeMismatchException":
      return "That code is incorrect. Check your email and try again.";
    case "ExpiredCodeException":
      return "That code has expired. Request a new one.";
    case "LimitExceededException":
    case "TooManyRequestsException":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "InvalidParameterException":
      return "Please check what you entered and try again.";
    case "NetworkError":
      return "Can't reach the server. Check your internet connection.";
  }

  // Amplify's own checks for blank fields, e.g. "EmptySignInPassword".
  if (name.startsWith("Empty")) {
    return "Please fill in every field.";
  }

  console.error(err);
  return "Something went wrong. Please try again.";
}
