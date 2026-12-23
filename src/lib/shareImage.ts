import { Capacitor, registerPlugin } from "@capacitor/core";
/** A single export file is used for browser downloads and Android sharing. */
export async function deliverImage(
  png: Blob,
  name: string,
  title: string,
  share: boolean,
) {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(Error("Could not prepare image."));
      reader.readAsDataURL(png);
    });
    if(!share&&Capacitor.getPlatform()==='android'){
      const picker=registerPlugin<{saveImage(options:{data:string;filename:string}):Promise<{saved:boolean}>}>('WrongImageExport');
      const result=await picker.saveImage({data,filename:name});
      return result.saved?'Saved to your selected destination.':'cancelled';
    }
    const directory = share ? Directory.Cache : Directory.Documents,
      path = `Wrong/${Date.now()}-${name}`;
    const result = await Filesystem.writeFile({
      path,
      data,
      directory,
      recursive: true,
    });
    if (share) {
      try {
        await Share.share({
          title,
          files: [result.uri],
          dialogTitle: "Send the receipts",
        });
      } catch (error) {
        if (
          /cancel/i.test(error instanceof Error ? error.message : String(error))
        )
          return "cancelled";
        throw error;
      }
      return "shared";
    }
    return "Saved in Documents / Wrong.";
  }
  const file = new File([png], name, { type: "image/png" });
  if (share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return "shared";
  }
  const url = URL.createObjectURL(png),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return "downloaded";
}
