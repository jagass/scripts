#!/bin/bash
# Construiește pachetul complet de Windows pe Linux: construieste.sh <versiune> <folder webview2 dezarhivat din NuGet> <folder referinte net462> <folder rezultat>
set -e
cd "$(dirname "$0")"; V=$1; WV=$2; REF=$3/build/.NETFramework/v4.6.2; O=$4/DrameScurte; mkdir -p "$O"
CSC=$(ls /usr/lib/dotnet/sdk/*/Roslyn/bincore/csc.dll | tail -1)
cp "$WV"/lib/net462/Microsoft.Web.WebView2.{Core,WinForms}.dll "$WV/runtimes/win-x64/native/WebView2Loader.dll" player.js DrameScurte.exe.config "$O/"; cp -r ../web "$O/"
printf '[assembly: System.Reflection.AssemblyTitle("Drame Scurte")][assembly: System.Reflection.AssemblyProduct("Drame Scurte")][assembly: System.Reflection.AssemblyVersion("%s.0.0")][assembly: System.Reflection.AssemblyFileVersion("%s.0.0")]' $V $V > /tmp/versiune_ds.cs
dotnet "$CSC" -nologo -noconfig -nostdlib+ -target:winexe -platform:x64 -optimize+ -utf8output -codepage:65001 -out:"$O/DrameScurte.exe" -win32icon:icon.ico -win32manifest:app.manifest \
  -r:"$REF/mscorlib.dll" -r:"$REF/System.dll" -r:"$REF/System.Core.dll" -r:"$REF/System.Drawing.dll" -r:"$REF/System.Windows.Forms.dll" -r:"$REF/Facades/System.Runtime.dll" \
  -r:"$O/Microsoft.Web.WebView2.Core.dll" -r:"$O/Microsoft.Web.WebView2.WinForms.dll" Program.cs /tmp/versiune_ds.cs
