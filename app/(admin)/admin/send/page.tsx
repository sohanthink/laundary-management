import type { Metadata } from "next";
import { ClientOnly } from "@/components/pos/client-only";
import { HotelChooser } from "@/components/pos/hotel-chooser";
import { getT } from "@/server/i18n";
import { getHotelChooserOptions } from "@/server/modules/hotels/queries";
import { getSendScreen } from "@/server/modules/send/queries";
import { SendPos } from "./send-pos";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Send") };
}

export default async function SendPage({ searchParams }: PageProps<"/admin/send">) {
  const { hotel: hotelParam } = await searchParams;
  const hotelId = typeof hotelParam === "string" ? hotelParam : undefined;
  const chooser = async () => (
    <HotelChooser hotels={await getHotelChooserOptions()} mode="send" title="Send to which hotel?" />
  );

  if (!hotelId) return chooser();
  const { hotel, rows, extraRows, itemRows, due } = await getSendScreen(hotelId);
  if (!hotel) return chooser();

  // Shown even without a deal: the hotel may only send its own pieces to wash.
  return (
    <ClientOnly>
      <SendPos
        key={hotel.id}
        hotel={{ id: hotel.id, name: hotel.name }}
        rows={rows}
        extraRows={extraRows}
        itemRows={itemRows}
        due={due}
      />
    </ClientOnly>
  );
}
