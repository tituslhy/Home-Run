# A workout plan from what you have
**Status:** in the drawer. The current workouts stay as they are.

**The idea.** Take a photo of the gym, the garage or the living room, or just describe it ("two dumbbells and
a sofa"), and get a workout plan built for that.

**How it could work**
1. The person adds photos or a description, plus any sore spots and how long they have.
2. An AI model that can read pictures lists the equipment it sees. The person corrects the list.
3. The plan is chosen from the app's own exercise list, filtered by equipment and sore spots. The AI picks and
   explains. It does not invent exercises, because each one needs a drawing, an instrument and safe limits.
4. The plan is saved, so gigs still work with no signal.

**What it needs**
- An API key for a model that reads images. OpenAI is the owner's first thought; compare price and quality then.
- **The key never goes in the app.** Anyone could read it there and spend the money. It lives as a secret in a
  small server function (a Supabase Edge Function fits), which only signed-in people can call.
- A limit per person per day and a spending cap, because the app is free and each request costs the owner.
- Photos resized first, location data removed, and not kept after the list is made. Say plainly that they go to
  an AI company.
- More exercises, tagged by equipment and by which joints they load.

**Worth asking first.** Would a tick list of equipment do most of this for free? It could ship first, with
photos as a shortcut for filling it in.
