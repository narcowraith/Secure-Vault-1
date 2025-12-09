import AuthScreen from "../AuthScreen";

export default function AuthScreenExample() {
  return (
    <AuthScreen
      mode="login"
      onAuthenticated={() => console.log("User authenticated!")}
    />
  );
}
