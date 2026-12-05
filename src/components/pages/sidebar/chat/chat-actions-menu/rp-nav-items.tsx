import {
  openRpTabAtom,
  roomPanelOpenAtom,
} from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

export function RpNavItems() {
  const t = useTranslations();
  const setOpenRpTab = useSetAtom(openRpTabAtom);
  const setRoomOpen = useSetAtom(roomPanelOpenAtom);

  return (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon name="zap" className="size-4" />
          {t("CHAT.MORE.EXTEND")}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem onClick={() => setRoomOpen(true)}>
            <Icon name="users" className="size-4" />
            {t("ROOM.HOST_TITLE")}
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/chat/providers" />}>
            <Icon name="server" className="size-4" />
            {t("CHAT.CUSTOM_PROVIDER.SIDEBAR_TAB")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setOpenRpTab("js-plugins")}>
            <Icon name="code" className="size-4" />
            {t("CHAT.JS_PLUGIN.SIDEBAR_TAB")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setOpenRpTab("voice")}>
            <Icon name="volume-2" className="size-4" />
            {t("CHAT.VOICE.SIDEBAR_TAB")}
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </>
  );
}
