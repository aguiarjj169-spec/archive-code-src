using System;using System.IO;using System.Text;using System.Diagnostics;using System.Runtime.InteropServices;using System.Collections.Generic;using System.Web.Script.Serialization;using Microsoft.Win32.SafeHandles;
sealed class ProcessHandle:SafeHandleZeroOrMinusOneIsInvalid{public ProcessHandle():base(true){}[DllImport("kernel32.dll")]static extern bool CloseHandle(IntPtr h);protected override bool ReleaseHandle(){return CloseHandle(handle);}}
static class ComboDumper{
 [DllImport("kernel32.dll",SetLastError=true)]static extern ProcessHandle OpenProcess(uint access,bool inherit,uint pid);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern bool QueryFullProcessImageName(ProcessHandle process,uint flags,StringBuilder image,ref uint size);
 [DllImport("kernel32.dll",SetLastError=true)]static extern bool GetProcessTimes(ProcessHandle h,out long creation,out long exit,out long kernel,out long user);
 [DllImport("Dbghelp.dll",SetLastError=true)]static extern bool MiniDumpWriteDump(ProcessHandle process,uint pid,SafeFileHandle file,uint type,IntPtr exception,IntPtr stream,IntPtr callback);
 static int Main(string[] args){try{
  uint pid=0;string output=null;bool full=false,verbose=false,self=false;
  for(int i=0;i<args.Length;i++){switch(args[i]){case "--help":Console.WriteLine("Combo Dumper 1.0\ncombo-dumper.exe --pid PID --out FILE.dmp [--full] [--verbose]\ncombo-dumper.exe --self-test --out FILE.dmp\nWindows MiniDumpWriteDump. No kernel driver or mapper is loaded. Exit 0 success, 1 failure.");return 0;case "--pid":if(++i>=args.Length||!uint.TryParse(args[i],out pid)||pid==0)throw new Exception("Invalid PID.");break;case "--out":if(++i>=args.Length)throw new Exception("Missing output.");output=Path.GetFullPath(args[i]);break;case "--full":full=true;break;case "--verbose":verbose=true;break;case "--self-test":self=true;break;default:throw new Exception("Unknown argument. Use --help.");}}
  if(self)pid=(uint)Process.GetCurrentProcess().Id;if(pid==0||output==null)throw new Exception("Supply --pid and --out, or use --help.");if(File.Exists(output)||File.Exists(output+".json"))throw new Exception("Output exists; choose a new filename.");
  using(var process=OpenProcess(0x0400|0x0010,false,pid)){
   if(process.IsInvalid)throw new Exception("OpenProcess failed: "+Marshal.GetLastWin32Error());var image=new StringBuilder(32768);uint count=32768;if(!QueryFullProcessImageName(process,0,image,ref count))throw new Exception("Cannot identify process image.");long creation,exit,kernel,user;if(!GetProcessTimes(process,out creation,out exit,out kernel,out user))throw new Exception("Cannot identify process creation time.");
   bool success;int error;long bytes;bool valid;
   using(var file=new FileStream(output,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None)){
    if(verbose)Console.Error.WriteLine("Capturing PID "+pid+" using Windows MiniDumpWriteDump.");
    success=MiniDumpWriteDump(process,pid,file.SafeFileHandle,0x1000|0x800|0x20|(full?2u:0u),IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);error=success?0:Marshal.GetLastWin32Error();file.Flush(true);bytes=file.Length;file.Position=0;byte[] magic=new byte[4];valid=success&&bytes>32&&file.Read(magic,0,4)==4&&BitConverter.ToUInt32(magic,0)==0x504d444d;
   }
   var report=new Dictionary<string,object>{{"ok",valid},{"backend","Windows MiniDumpWriteDump"},{"pid",pid},{"creationFileTime",creation},{"image",image.ToString()},{"output",output},{"bytes",bytes},{"full",full},{"win32Error",error}};string json=new JavaScriptSerializer().Serialize(report);File.WriteAllText(output+".json",json+Environment.NewLine,new UTF8Encoding(false));Console.WriteLine(json);return valid?0:1;
  }
 }catch(Exception error){Console.Error.WriteLine("Combo Dumper: "+error.Message);return 1;}}
}
