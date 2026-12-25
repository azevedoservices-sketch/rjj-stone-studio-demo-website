import { fakeStripe } from "../stripe-fake";
await fakeStripe().listen(3199);
console.log("stand-in for Stripe on 3199");
