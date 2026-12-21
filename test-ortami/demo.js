let adim = 1;
  document.getElementById("ileri").onclick = () => { adim = Math.min(12, adim + 1); document.getElementById("adim").textContent = adim + "/12"; if (adim >= 3) document.getElementById("rehber").style.display = "none"; };
  document.getElementById("gorevler").onclick = () => { document.getElementById("ana").style.display = "none"; document.getElementById("gorevler-ekran").style.display = "block"; };
  document.getElementById("ayarlar").onclick = () => { ayarlariAc(); };
  let kasa = 0;
  document.getElementById("sat").onclick = () => setTimeout(() => { kasa += 120; document.getElementById("kasa").textContent = "Kasa: " + kasa + " ₺"; }, 1800);
  document.getElementById("baslat").onclick = () => { document.getElementById("rehber").remove(); document.body.insertAdjacentHTML("beforeend", "<h2 style='padding:16px'>Üretim başladı!</h2>"); };
