
$('scanOpen').onclick=async()=>{
  if(!window.isSecureContext){
    toast('Para usar la cámara, abre la web mediante un enlace HTTPS.');
    return;
  }
  if(!window.Html5Qrcode){
    toast('No se pudo cargar el lector QR. Revisa tu conexión.');
    return;
  }
  $('scannerDialog').showModal();
  $('scanStatus').textContent='Solicitando permiso de cámara…';
  scanner=new Html5Qrcode('reader');
  try{
    await scanner.start(
      {facingMode:'environment'},
      {fps:10,qrbox:{width:230,height:230}},
      async decoded=>{
        if(scanLock)return;
        scanLock=true;
        $('scanStatus').textContent='¡Código leído!';
        await stopScanner();
        $('scannerDialog').close();
        handleQR(decoded);
      },
      ()=>{}
    );
    $('scanStatus').textContent='Apunta la cámara al código QR.';
  }catch(err){
    $('scanStatus').textContent='No se pudo iniciar la cámara. Revisa los permisos del navegador.';
    toast('No se pudo acceder a la cámara');
  }
};
