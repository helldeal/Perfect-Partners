import { LegoEntry } from "../api/models/lego";
import useModalStore from "../store/modalStore";
import { toLegoEntry } from "../utils/lego";

export const useOpenLego = () => {
  const openModal = useModalStore((state) => state.openModal);
  const setShowContent = useModalStore((state) => state.setShowContent);
  return (lego: LegoEntry) => {
    openModal({ lego: toLegoEntry(lego) });
    setShowContent(true);
  };
};
